# Revolution Rumble

- `frontend/`: static React/Vite application, assets, frontend tests.
- `backend/`: Express/Mongoose API, shared scoring logic, backend tests.
- `docs/`: setup and deployment documentation.

See [setup and Render deployment](docs/README.md).
See the [Part 1 release audit and go-live checks](docs/RELEASE-AUDIT.md) before shipping.

```sh
npm --prefix backend ci
npm --prefix frontend ci
npm test
npm run check
```

Run `npm run dev:backend` and `npm run dev:frontend` in separate terminals.

For the Render backend, leave Root Directory empty, set Build Command to `npm run deploy:backend`, and Start Command to `npm start`. Configure the backend environment as described in the setup guide.
