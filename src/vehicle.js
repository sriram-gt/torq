import {importedRig} from './imported-rig.js'
import {vehicle} from './catalog.js'

export function createVehicle(truck){
  return importedRig(truck,vehicle)
}
