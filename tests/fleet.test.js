import test from 'node:test'
import {execFileSync} from 'node:child_process'
import {vehicles,trails} from '../src/catalog.js'

for(const {id:vehicle} of vehicles)for(const {id:trail} of trails){
  test(vehicle+' completes '+trail+' against the generated obstacles',t=>{
    const output=execFileSync(process.execPath,['tests/fleet-drive.js',vehicle,trail],{encoding:'utf8'})
    t.diagnostic(output.trim())
  })
}
