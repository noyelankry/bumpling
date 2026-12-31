// The fruit or vegetable of each week: matched by length before week 14, by average weight from then on.
// Baby weights: Hadlock 1991, ln(g) = 0.578 + 0.332w - 0.00354w². Fruit weights: weightofstuff.com/?p=868, usual shop sizes.
import AsyncStorage from '@react-native-async-storage/async-storage'

export type Fruit = keyof typeof LAST_WEEK

const LAST_WEEK = {
  lentil: 6, blueberry: 7, raspberry: 8, cherry: 9, strawberry: 10, fig: 11, plum: 12, peach: 13,
  lemon: 14, banana: 15, avocado: 16, corn: 17, apple: 18, pomegranate: 19, mango: 20, grapefruit: 21,
  papaya: 22, eggplant: 23, coconut: 24, lettuce: 25, cabbage: 26, squash: 28, pineapple: 30, melon: 32,
  pumpkin: 35, watermelon: 38, basket: Infinity,
}

export const FIRST_FRUIT_WEEK = 6
export const FIRST_WEIGHT_WEEK = 14

/** An average baby's weight, from FIRST_WEIGHT_WEEK on. */
export const babyGrams = (week: number) => Math.exp(0.578 + 0.332 * week - 0.00354 * week ** 2)

export function fruitOfWeek(week: number): Fruit {
  return (Object.keys(LAST_WEEK) as Fruit[]).find(f => week <= LAST_WEEK[f]) ?? 'basket'
}

const SHOW_KEY = 'tinyfistbump_show_fruit'

export async function loadShowFruit(): Promise<boolean> {
  return (await AsyncStorage.getItem(SHOW_KEY)) !== 'false'
}

export async function saveShowFruit(show: boolean): Promise<void> {
  await AsyncStorage.setItem(SHOW_KEY, String(show))
}
