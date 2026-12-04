import { PmAmmClient } from '@pm-amm/sdk'
import { Connection, PublicKey } from '@solana/web3.js'
import { PRACTICE_COLLATERAL, PRACTICE_PROGRAM, PRACTICE_RPC } from '../shared/forecastr-devnet.mjs'

const address = new PublicKey(process.argv[2] || 'FZPNEptKF49WCiJXHV32tDHi9VgGtFpTdLgbL52T3i3H')
const program = new PublicKey(PRACTICE_PROGRAM)
const collateral = new PublicKey(PRACTICE_COLLATERAL)
const connection = new Connection(PRACTICE_RPC, {
  commitment: 'confirmed',
  disableRetryOnRateLimit: true,
  fetch: (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(12_000) }),
})
const accountInfo = await connection.getAccountInfo(address)
if (!accountInfo?.owner.equals(program)) throw new Error('Not a Predict Spark Devnet market.')
const client = PmAmmClient.readOnly(connection, program, collateral)
const market = client.program.coder.accounts.decode('market', accountInfo.data)
if (!market.collateralMint.equals(collateral)) throw new Error('Unexpected Devnet collateral mint.')
console.log(JSON.stringify({
  cluster: 'devnet',
  address: address.toBase58(),
  authority: market.authority.toBase58(),
  collateral: market.collateralMint.toBase58(),
  resolved: market.resolved,
  winningSide: market.winningSide === 1 ? 'yes' : market.winningSide === 2 ? 'no' : null,
}, null, 2))
