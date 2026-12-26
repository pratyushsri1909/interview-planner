# Interview Planner frontend

This is the React, Vite and Sass portion of the MERN application. See the [root README](../README.md) and [setup guide](../SETUP.md) for MongoDB, Express and Gemini configuration.

Run `npm ci` and `npm run dev` here with the API running on localhost port 3000. Vite serves [localhost:5173](http://localhost:5173) and proxies `/api`. No private settings belong in this folder.

Run `npm run lint` and `npm run build` before starting the backend browser suite. Express serves the generated `dist` folder in production.


Design references came from the Interview Planner Stitch export. Reusable layout and navigation live in src/Layout.jsx. Shared styles, local font declarations and public pages use src/style.scss and src/style/. Authentication and interview screens keep their feature-specific Sass. The four font families and their OFL notices are in public/fonts.
