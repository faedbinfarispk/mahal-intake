export async function compressImage(file, options = {}) {
  const maxWidth = options.maxWidth || 1280
  const maxHeight = options.maxHeight || 1280
  const quality = options.quality || 0.8

  const imageBitmap = await createImageBitmap(file)
  const { width, height } = fitSize(imageBitmap.width, imageBitmap.height, maxWidth, maxHeight)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { alpha: false })
  ctx.drawImage(imageBitmap, 0, 0, width, height)

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
  const compressedFile = new File([blob], toJpegName(file.name), { type: 'image/jpeg' })
  return compressedFile
}

function fitSize(srcW, srcH, maxW, maxH) {
  const ratio = Math.min(maxW / srcW, maxH / srcH, 1)
  return { width: Math.round(srcW * ratio), height: Math.round(srcH * ratio) }
}

function toJpegName(name) {
  const base = name.replace(/\.[^.]+$/, '')
  return base + '.jpg'
}


