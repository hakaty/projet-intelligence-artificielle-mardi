export interface VideoFirstFrame {
  dataUrl: string
  width: number
  height: number
}

/** Extrait la première image d'une vidéo via <video> + <canvas>, côté navigateur. */
export function extractFirstFrame(objectUrl: string): Promise<VideoFirstFrame> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    video.preload = 'auto'
    video.muted = true
    video.playsInline = true

    video.onloadeddata = () => {
      const canvas = document.createElement('canvas')
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Canvas 2D indisponible'))
        return
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      resolve({ dataUrl: canvas.toDataURL('image/jpeg', 0.85), width: canvas.width, height: canvas.height })
    }
    video.onerror = () => reject(new Error('Vidéo illisible'))
    video.src = objectUrl
  })
}
