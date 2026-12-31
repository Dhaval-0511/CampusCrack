# Campus Crack client

The React app uses the Express API and Neon. Start the API from server with npm start after building. Run npm run dev in client, or npm run build followed by npm run preview. Open http://127.0.0.1:5174 to match the server's origin policy. Vite proxies /api to 127.0.0.1:4000. For hosting, configure the same path on the web server and set APP_ORIGIN to the HTTPS site origin.

Guests can read and search. Choose Sign in or visit /register. Student accounts can save and download. Admins can publish and delete materials from lists or details. The owner can access /user-management and /messages from the account menu. Contact messages are stored in the site inbox. VITE_CONTACT_EMAIL can optionally show a public email link.

Run npm test after building with the backend running for responsive guest checks in Edge. See server/README.md for connected checks.
