import { describe, expect, it } from 'vitest'
import {
  MAX_FILE_SIZE_BYTES,
  validateFileTypeAndSize,
  validateVideoDuration,
} from '@/lib/media-validation'

function fakeFile(name: string, type: string, size: number): File {
  return new File([new Blob([new Uint8Array(size)])], name, { type })
}

describe('validateFileTypeAndSize', () => {
  it('accepte une vidéo MP4 de taille correcte', () => {
    const file = fakeFile('clip.mp4', 'video/mp4', 1024)
    expect(validateFileTypeAndSize(file)).toBeNull()
  })

  it('accepte une image JPG ou PNG', () => {
    expect(validateFileTypeAndSize(fakeFile('photo.jpg', 'image/jpeg', 1024))).toBeNull()
    expect(validateFileTypeAndSize(fakeFile('photo.png', 'image/png', 1024))).toBeNull()
  })

  it('refuse un type non supporté', () => {
    const error = validateFileTypeAndSize(fakeFile('clip.mov', 'video/quicktime', 1024))
    expect(error?.code).toBe('type')
  })

  it('refuse un fichier de plus de 50 Mo', () => {
    const error = validateFileTypeAndSize(fakeFile('clip.mp4', 'video/mp4', MAX_FILE_SIZE_BYTES + 1))
    expect(error?.code).toBe('size')
  })
})

describe('validateVideoDuration', () => {
  it('accepte une vidéo de 2 minutes ou moins', () => {
    expect(validateVideoDuration(120)).toBeNull()
    expect(validateVideoDuration(45)).toBeNull()
  })

  it('refuse une vidéo de plus de 2 minutes', () => {
    const error = validateVideoDuration(121)
    expect(error?.code).toBe('duration')
  })
})
