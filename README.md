# Revolution Rumble

The public website is a static React/Vite application in `frontend/`. Its API runs inside the Nielsen Innovations backend, following the same arrangement as Sandgate Seniors. This project contains no Express server, database models, admin screens or backend deployment.

Bowler Hub, accounts, event entries, squad reservations, results and player statistics use `https://personal-website-53mf.onrender.com/revolution-rumble/api`. Website management opens the [Nielsen Innovations client portal](https://nielseninnovations.com/clientportal/website-admin?site=revolution-rumble). Old admin addresses redirect there.

```sh
npm --prefix frontend ci
npm run dev
npm test
npm run check
```

`npm run build` creates `frontend/dist`. `npm start` previews that build locally. See [setup and deployment](docs/README.md) and [bowler authentication](docs/AUTHENTICATION.md).
