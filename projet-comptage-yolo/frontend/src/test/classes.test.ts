import { describe, expect, it } from 'vitest'
import { classLabel, directionLabel, toVehicleClass } from '@/lib/classes'

describe('correspondance des classes et des sens de l’API', () => {
  it('traduit les classes COCO anglaises en français', () => {
    expect(classLabel('car')).toBe('Voiture')
    expect(classLabel('motorcycle')).toBe('Moto')
    expect(classLabel('bus')).toBe('Bus')
    expect(classLabel('truck')).toBe('Camion')
  })

  it('convertit vers la clé VehicleClass utilisée par ClassBadge', () => {
    expect(toVehicleClass('car')).toBe('voiture')
    expect(toVehicleClass('truck')).toBe('camion')
    expect(toVehicleClass('inconnu')).toBeUndefined()
  })

  it('traduit les sens in/out en Entrées/Sorties', () => {
    expect(directionLabel('in')).toBe('Entrées')
    expect(directionLabel('out')).toBe('Sorties')
  })
})
