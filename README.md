# Santa Spin 🎄🎁

A Secret Santa wheel for a group on different phones. The organiser enters the names, the app makes **one secret draw** (nobody gets themselves, nobody is picked twice), and everyone opens the group link, taps their name, taps their name (it locks to their phone) and spins to reveal their Christmas friend.

- `index.html`: the whole app (wheel and reveal drawn in canvas, no images).
- `api/`: Vercel serverless functions. The draw lives in Upstash Redis; the server only ever tells each person their own match.

## Deploy
1. Import this repo in Vercel (no build settings needed).
2. In the Vercel project: **Storage → Upstash for Redis (free) → Create → Connect** to the project.
3. Redeploy. Open the site, tap *Start a new Secret Santa*, and share the group link.

The organiser is one of the players: they can unlock a name if someone switches phones (only before that person spins) but can never see the pairs. Households (couples, families) never get each other.

Optional: set `PIN_SALT` to any random text in the project's environment variables.
