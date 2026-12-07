import { QrEncoder } from "@hazae41/visage"

export function print(text: string) {
  const source = new TextEncoder().encode(text)
  const matrix = new QrEncoder("byte").encode(source)

  const bitset = new Array(...matrix.array)

  console.log()

  for (let row = 0; row < matrix.width; row++)
    console.log(bitset.slice(row * matrix.width, (row + 1) * matrix.width).map(b => b % 2 ? "██" : "  ").join(""))

  console.log()
}