import { describe, expect, it } from 'vitest'
import { classLabel, classLabelSingular, directionLabel, toVehicleClass } from '@/lib/classes'

describe('correspondance des classes et des sens de l’API', () => {
  it('traduit les classes COCO anglaises en français, au pluriel (tuiles, légendes, exports)', () => {
    expect(classLabel('car')).toBe('Voitures')
    expect(classLabel('motorcycle')).toBe('Motos')
    expect(classLabel('bus')).toBe('Bus')
    expect(classLabel('truck')).toBe('Camions')
  })

  it('garde le singulier pour une ligne représentant un seul véhicule (tableau du Résultat image)', () => {
    expect(classLabelSingular('car')).toBe('Voiture')
    expect(classLabelSingular('motorcycle')).toBe('Moto')
    expect(classLabelSingular('truck')).toBe('Camion')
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
