import { canvas } from '../assets/textures.js'
import { random } from '../core/math.js'

function useCanvas(ctx, variable) {
  ctx.canvas.toBlob((blob) => {
    if (blob) document.documentElement.style.setProperty(variable, 'url(' + URL.createObjectURL(blob) + ')')
  })
}
export function identity() {
  const c = canvas(820, 330),
    r = random(237)
  c.fillRect(0, 0, 820, 330)
  c.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 25000; i++) {
    c.globalAlpha = r(0.11, 0.75)
    const x = r(0, 820),
      y = r(0, 330),
      s = i < 23800 ? r(0.4, 2.36) : r(1.3, 4.1)
    c.fillRect(x, y, s, s * r(0.31, 0.95))
    if (i < 182) {
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + r(-27, 32), y + r(-6, 6))
      c.stroke()
    }
  }
  useCanvas(c, '--weather')
  c.globalCompositeOperation = 'source-in'
  c.globalAlpha = 0.059
  c.fillStyle = '#3a210c'
  c.fillRect(0, 0, 820, 330)
  c.globalCompositeOperation = 'source-over'
  for (let i = 0; i < 35000; i++) {
    c.globalAlpha = r(0.22, 0.87)
    c.fillStyle = r() < 0.43 ? '#171413' : '#f6cb8b'
    c.fillRect(r(0, 820), r(0, 330), r(0.5, 2), r(0.3, 2.1))
  }
  useCanvas(c, '--grit')
  document.getElementById('wheels').innerHTML = Array.from(
    { length: 8 },
    (_, i) => '<circle cx="' + (44 + i * 6.14) + '" cy="33" r="4.1"/>',
  ).join('')
}
