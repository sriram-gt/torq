import {describe,test} from 'node:test'
import {execFile} from 'node:child_process'
import {availableParallelism} from 'node:os'
import {promisify} from 'node:util'
import {vehicles,trails} from '../src/catalog.js'

// Each drive has its own process and asset set. Bound memory while
// allowing independent routes to use the runner's available cores.
const drive=promisify(execFile)
describe('Fleet drives',{concurrency:Math.min(4,availableParallelism())},()=>{
  for(const {id:vehicle} of vehicles)for(const {id:trail} of trails){
    test(vehicle+' completes '+trail+' against the generated obstacles',async t=>{
      const {stdout}=await drive(process.execPath,['tests/fleet-drive.js',vehicle,trail],{windowsHide:true})
      t.diagnostic(stdout.trim())
    })
  }
})
