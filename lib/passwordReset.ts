// A checked code signs the person in before the new password is saved, so the root layout must not move them yet.
let resetting = false

export function setResettingPassword(value: boolean): void {
  resetting = value
}

export function isResettingPassword(): boolean {
  return resetting
}
