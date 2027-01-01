import {execFileSync, spawnSync} from 'node:child_process'

const [action, ...args] = process.argv.slice(2)

function check(revision = 'HEAD') {
  // Limit a single SHA to that commit, including when it has two parents.
  const range = revision.includes('..') ? revision : revision + '^!'
  const dates = execFileSync('git', [
    'log', '--format=%h %aI %cI', '--end-of-options', range, '--'
  ], {encoding: 'utf8'}).trim()
  for (const line of dates.split('\n')) {
    if (!line) continue
    const [hash, author, committer] = line.trim().split(' ')
    if (!author.endsWith('+05:30') || !committer.endsWith('+05:30')) {
      console.error(`Expected +05:30 on ${hash}. Author ${author}, committer ${committer}.`)
      process.exitCode = 1
    }
  }
}

if (action === 'check' && args.length <= 1) {
  check(args[0])
} else if (action === 'commit' || action === 'merge') {
  // Git's raw date keeps the current instant and records the IST offset.
  const now = Math.floor(Date.now() / 1000) + ' +0530'
  const command = action === 'merge' ? ['merge', '--no-ff'] : ['commit']
  const result = spawnSync('git', [...command, ...args], {
    stdio: 'inherit',
    env: {...process.env, GIT_AUTHOR_DATE: now, GIT_COMMITTER_DATE: now}
  })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
  check()
} else {
  console.error('Run git-ist.mjs with commit <args>, merge <args> or check [commit or range].')
  process.exitCode = 2
}
