import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

// The craving itself is left out: lock screens are public, and this passes through Expo and Apple.
function message(language: string, name: string | null) {
  if (language === 'he') {
    const prefix = name && /^[\u0590-\u05FF]/.test(name) ? 'ל' : 'ל-'
    return { title: name ? `${prefix}${name} יש חשק למשהו` : 'יש חשק חדש', body: 'אפשר לראות מה בא לה עכשיו ב-Tiny Fist Bump.' }
  }
  return { title: name ? `${name} is craving something` : 'New craving', body: 'Open Tiny Fist Bump to see what sounds good.' }
}

type Ticket = { status: string; message?: string; details?: { error?: string } }

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })

  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '')
  const { data: auth } = await admin.auth.getUser(jwt)
  const userId = auth?.user?.id
  if (!userId) return json({ error: 'unauthorized' }, 401)

  const { entryId } = await req.json().catch(() => ({}))
  if (typeof entryId !== 'string') return json({ error: 'entryId required' }, 400)

  // Claims the entry atomically, and only if it is the caller's own shared craving.
  const { data: entry, error: claimError } = await admin
    .from('brain_dump_entries')
    .update({ partner_notified_at: new Date().toISOString() })
    .eq('id', entryId)
    .eq('user_id', userId)
    .eq('kind', 'craving')
    .eq('shared_with_partner', true)
    .is('partner_notified_at', null)
    .select('id, pregnancy_id')
    .maybeSingle()
  if (claimError) return json({ error: claimError.message }, 500)
  if (!entry?.pregnancy_id) return json({ sent: 0 })

  // Nothing went out, so the app may ask again.
  const failed = async (error: string, status = 500) => {
    await admin.from('brain_dump_entries').update({ partner_notified_at: null }).eq('id', entry.id)
    return json({ error }, status)
  }

  // Only who can see this pregnancy: a new one may still be private.
  const { data: members, error: membersError } = await admin
    .from('pregnancy_members')
    .select('user_id')
    .eq('pregnancy_id', entry.pregnancy_id)
    .eq('role', 'partner')
    .not('accepted_at', 'is', null)
  if (membersError) return failed(membersError.message)
  if (!members.length) return json({ sent: 0 })

  const { data: tokens, error: tokensError } = await admin
    .from('push_tokens')
    .select('token, language')
    .in('user_id', members.map(m => m.user_id))
  if (tokensError) return failed(tokensError.message)
  if (!tokens.length) return json({ sent: 0 })

  const { data: profile } = await admin.from('profiles').select('full_name').eq('id', userId).maybeSingle()
  const name = profile?.full_name?.trim().split(/\s+/)[0] || null

  // One request each: Expo refuses a whole request that mixes tokens from two Expo projects.
  const tickets = await Promise.all(tokens.map(async ({ token, language }): Promise<Ticket> => {
    try {
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify([{ to: token, sound: 'default', priority: 'high', channelId: 'default', data: { type: 'craving' }, ...message(language, name) }]),
      })
      if (!response.ok) return { status: 'error', message: `${response.status} ${await response.text()}` }
      return (await response.json()).data?.[0] ?? { status: 'error', message: 'no ticket' }
    } catch (error) {
      return { status: 'error', message: String(error) }
    }
  }))
  const dead = tokens.filter((_, i) => tickets[i]?.details?.error === 'DeviceNotRegistered').map(t => t.token)
  if (dead.length) await admin.from('push_tokens').delete().in('token', dead)
  for (const ticket of tickets) if (ticket.status === 'error') console.error('Expo ticket error', ticket.message)

  const sent = tickets.filter(ticket => ticket.status === 'ok').length
  if (!sent && dead.length < tokens.length) return failed('push_failed', 502)
  return json({ sent })
})
