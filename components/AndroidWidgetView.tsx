// The Android home screen widget. Android has no layout direction here, so Hebrew is mirrored by hand.
import { FlexWidget, ImageWidget, SvgWidget, TextWidget, type ColorProp } from 'react-native-android-widget'

export type WidgetView = {
  rtl: boolean
  empty: string
  now: { title: string; toGo: string; line: string; image: string; appointment: string; alert: string; cravings: string; cravingsShort: string } | null
}

const PICTURES: Record<string, number> = {
  foot: require('../widget/Assets.xcassets/foot.imageset/foot.png'),
  lentil: require('../widget/Assets.xcassets/lentil.imageset/lentil.png'),
  blueberry: require('../widget/Assets.xcassets/blueberry.imageset/blueberry.png'),
  raspberry: require('../widget/Assets.xcassets/raspberry.imageset/raspberry.png'),
  cherry: require('../widget/Assets.xcassets/cherry.imageset/cherry.png'),
  strawberry: require('../widget/Assets.xcassets/strawberry.imageset/strawberry.png'),
  fig: require('../widget/Assets.xcassets/fig.imageset/fig.png'),
  plum: require('../widget/Assets.xcassets/plum.imageset/plum.png'),
  peach: require('../widget/Assets.xcassets/peach.imageset/peach.png'),
  lemon: require('../widget/Assets.xcassets/lemon.imageset/lemon.png'),
  banana: require('../widget/Assets.xcassets/banana.imageset/banana.png'),
  avocado: require('../widget/Assets.xcassets/avocado.imageset/avocado.png'),
  corn: require('../widget/Assets.xcassets/corn.imageset/corn.png'),
  apple: require('../widget/Assets.xcassets/apple.imageset/apple.png'),
  pomegranate: require('../widget/Assets.xcassets/pomegranate.imageset/pomegranate.png'),
  mango: require('../widget/Assets.xcassets/mango.imageset/mango.png'),
  grapefruit: require('../widget/Assets.xcassets/grapefruit.imageset/grapefruit.png'),
  papaya: require('../widget/Assets.xcassets/papaya.imageset/papaya.png'),
  eggplant: require('../widget/Assets.xcassets/eggplant.imageset/eggplant.png'),
  coconut: require('../widget/Assets.xcassets/coconut.imageset/coconut.png'),
  lettuce: require('../widget/Assets.xcassets/lettuce.imageset/lettuce.png'),
  cabbage: require('../widget/Assets.xcassets/cabbage.imageset/cabbage.png'),
  squash: require('../widget/Assets.xcassets/squash.imageset/squash.png'),
  pineapple: require('../widget/Assets.xcassets/pineapple.imageset/pineapple.png'),
  melon: require('../widget/Assets.xcassets/melon.imageset/melon.png'),
  pumpkin: require('../widget/Assets.xcassets/pumpkin.imageset/pumpkin.png'),
  watermelon: require('../widget/Assets.xcassets/watermelon.imageset/watermelon.png'),
  basket: require('../widget/Assets.xcassets/basket.imageset/basket.png'),
}

const HEART = '<svg viewBox="0 0 24 24"><path fill="#C9705A" d="M12 21C5 15.5 2 12.3 2 8.5 2 5.4 4.4 3 7.4 3 9.2 3 11 3.9 12 5.3 13 3.9 14.8 3 16.6 3 19.6 3 22 5.4 22 8.5 22 12.3 19 15.5 12 21Z"/></svg>'
const CALENDAR = '<svg viewBox="0 0 24 24"><path fill="none" stroke="#756A62" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M5 5H19A2 2 0 0 1 21 7V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V7A2 2 0 0 1 5 5ZM3 10H21M8 3V6M16 3V6"/></svg>'

const BELL = '<svg viewBox="0 0 24 24"><path fill="none" stroke="#9A5230" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M6 17V11A6 6 0 0 1 18 11V17L20 19H4ZM10 22H14M12 3V5"/></svg>'

const INK = '#2B2420'
const SOFT = '#756A62'
const ACCENT = '#9A5230'
const WIDE = 220

export function AndroidWidgetView({ view, width, height }: { view: WidgetView; width: number; height: number }) {
  const { now, rtl } = view
  const wide = width >= WIDE
  const side = rtl ? 'right' : 'left'
  const ordered = <T,>(items: T[]) => (rtl ? [...items].reverse() : items)
  const text = (value: string, size: number, color: ColorProp, align: 'left' | 'right' | 'center', bold = false, maxLines = 1) => (
    <TextWidget
      text={value}
      maxLines={maxLines}
      truncate="END"
      allowFontScaling={false}
      style={{ fontSize: size, color, textAlign: align, width: 'match_parent', ...(bold && (rtl ? { fontWeight: '700' as const } : { fontFamily: 'Poppins_600SemiBold' })) }}
    />
  )
  const iconRow = (icon: string, value: string, color: ColorProp) => (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', marginTop: 3 }}>
      {ordered([
        <SvgWidget svg={icon} style={{ width: 14, height: 14 }} />,
        <FlexWidget style={{ flex: 1, [rtl ? 'marginRight' : 'marginLeft']: 5 }}>{text(value, 12.5, color, side)}</FlexWidget>,
      ])}
    </FlexWidget>
  )
  const card = (children: any) => (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{ width: 'match_parent', height: 'match_parent', backgroundColor: '#FFF9F4', borderRadius: 28, padding: 12, justifyContent: 'center', alignItems: 'center' }}
    >
      {children}
    </FlexWidget>
  )
  if (!now) return card(text(view.empty, 16, INK, 'center', true, 2))

  const strip = (now.cravings !== '' || now.alert !== '') && height >= (wide ? 130 : 160)
  const free = height - 24 - (strip ? 42 : 0)

  if (!wide) {
    const picture = Math.round(Math.min(width - 40, free - 50, 110))
    return card([
      picture >= 30 && <ImageWidget image={PICTURES[now.image]} imageWidth={picture} imageHeight={picture} />,
      text(now.title, 17, INK, 'center', true),
      text(now.toGo, 13, SOFT, 'center'),
      strip && notice(now.cravingsShort, now.alert, rtl, true),
    ])
  }

  const picture = Math.round(Math.max(40, Math.min(free, 104, width * 0.32)))
  const cravings = width < 300 ? now.cravingsShort : now.cravings
  const first = cravings || now.alert
  // Too short for the strip: it takes the place of the smaller rows.
  const inline = first !== '' && !strip
  // Cravings have the strip, so a reminder takes the fruit's row.
  const alert = strip && cravings !== '' && now.alert !== '' && free >= 72
  // Each row is dropped when the widget is too short for it, least important first.
  const appointment = !inline && now.appointment !== '' && free >= (alert ? 94 : 76)
  const line = !inline && !alert && now.line !== '' && free >= (appointment ? 94 : 72)
  return card([
    <FlexWidget style={{ width: 'match_parent', flex: 1, flexDirection: 'row', alignItems: 'center' }}>
      {ordered([
        <ImageWidget image={PICTURES[now.image]} imageWidth={picture} imageHeight={picture} />,
        <FlexWidget style={{ flex: 1, [rtl ? 'marginRight' : 'marginLeft']: 12 }}>
          {[
            text(now.title, 22, INK, side, true),
            text(now.toGo, 14, INK, side),
            line && text(now.line, 13, SOFT, side, false, free >= (appointment ? 112 : 92) ? 2 : 1),
            appointment && iconRow(CALENDAR, now.appointment, SOFT),
            alert && iconRow(BELL, now.alert, ACCENT),
            inline && iconRow(cravings ? HEART : BELL, first, ACCENT),
          ]}
        </FlexWidget>,
      ])}
    </FlexWidget>,
    strip && notice(cravings, now.alert, rtl, false),
  ])
}

/** Cravings first; a reminder when none are waiting. */
function notice(cravings: string, alert: string, rtl: boolean, small: boolean) {
  const row = [
    !small && <SvgWidget svg={cravings ? HEART : BELL} style={{ width: 16, height: 16 }} />,
    <FlexWidget style={{ flex: 1, [rtl ? 'marginRight' : 'marginLeft']: small ? 0 : 8 }}>
      <TextWidget
        text={cravings || alert}
        maxLines={1}
        truncate="END"
        allowFontScaling={false}
        style={{ fontSize: small ? 11 : 14, color: ACCENT, fontWeight: '600', textAlign: small ? 'center' : rtl ? 'right' : 'left', width: 'match_parent' }}
      />
    </FlexWidget>,
  ]
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: cravings ? 'tinyfistbump:///cravings' : 'tinyfistbump:///notifications' }}
      style={{ width: 'match_parent', height: 36, marginTop: 6, flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8E3D4', borderRadius: 16, paddingHorizontal: small ? 6 : 12 }}
    >
      {rtl ? row.reverse() : row}
    </FlexWidget>
  )
}
