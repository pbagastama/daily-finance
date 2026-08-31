import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { ExtractedStatement } from '@/lib/import/types'

const MIN_USEFUL_PDF_TEXT = 80
const MAX_PDF_PAGES = 20

type ProgressCallback = (progress: number, status: string) => void

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Gagal menyiapkan halaman PDF untuk OCR.'))
    }, 'image/png')
  })
}

async function recognizeImages(images: Blob[], onProgress: ProgressCallback): Promise<string> {
  const { createWorker } = await import('tesseract.js')
  let currentPage = 0
  const worker = await createWorker('eng', undefined, {
    logger: (message) => {
      if (message.status !== 'recognizing text') return
      const pageProgress = (currentPage + message.progress) / Math.max(images.length, 1)
      onProgress(pageProgress, `OCR halaman ${currentPage + 1}/${images.length}`)
    },
  })

  try {
    const pages: string[] = []
    for (let index = 0; index < images.length; index++) {
      currentPage = index
      const result = await worker.recognize(images[index])
      pages.push(result.data.text)
    }
    return pages.join('\n')
  } finally {
    await worker.terminate()
  }
}

async function extractPdf(file: File, onProgress: ProgressCallback): Promise<ExtractedStatement> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

  const bytes = new Uint8Array(await file.arrayBuffer())
  const loadingTask = pdfjs.getDocument({ data: bytes })
  const document = await loadingTask.promise

  try {
    if (document.numPages > MAX_PDF_PAGES) {
      throw new Error(`PDF terlalu panjang. Maksimal ${MAX_PDF_PAGES} halaman per file.`)
    }

    const textPages: string[] = []
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
      onProgress((pageNumber - 1) / document.numPages, `Membaca PDF halaman ${pageNumber}`)
      const page = await document.getPage(pageNumber)
      const content = await page.getTextContent()
      let pageText = ''

      for (const item of content.items) {
        if (!('str' in item)) continue
        pageText += `${item.str}${item.hasEOL ? '\n' : ' '}`
      }
      textPages.push(pageText)
    }

    const text = textPages.join('\n')
    if (text.replace(/\s/g, '').length >= MIN_USEFUL_PDF_TEXT) {
      onProgress(1, 'Teks PDF berhasil dibaca')
      return { text, method: 'pdf-text' }
    }

    const pageImages: Blob[] = []
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
      onProgress(
        (pageNumber - 1) / document.numPages,
        `Menyiapkan OCR halaman ${pageNumber}/${document.numPages}`,
      )
      const page = await document.getPage(pageNumber)
      const viewport = page.getViewport({ scale: 2 })
      const canvas = window.document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Browser tidak mendukung pemrosesan gambar.')

      await page.render({ canvas, canvasContext: context, viewport }).promise
      pageImages.push(await canvasToBlob(canvas))
      canvas.width = 0
      canvas.height = 0
    }

    const ocrText = await recognizeImages(pageImages, onProgress)
    return { text: ocrText, method: 'ocr' }
  } finally {
    await loadingTask.destroy()
  }
}

export async function extractStatementFile(
  file: File,
  onProgress: ProgressCallback,
): Promise<ExtractedStatement> {
  const name = file.name.toLowerCase()
  if (file.type === 'application/pdf' || name.endsWith('.pdf')) {
    return extractPdf(file, onProgress)
  }

  if (/\.(heic|heif)$/.test(name) || file.type === 'image/heic' || file.type === 'image/heif') {
    throw new Error('Format HEIC belum didukung. Unggah ulang sebagai JPG, PNG, atau PDF.')
  }

  if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/.test(name)) {
    const text = await recognizeImages([file], onProgress)
    return { text, method: 'ocr' }
  }

  throw new Error(`Format "${file.name}" tidak didukung. Gunakan PDF atau gambar.`)
}
