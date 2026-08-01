import "dotenv/config";
import { createApp } from "./app";
import { promoteDuePublications } from "./services/publish.service";

const app = createApp();
const port = Number(process.env.PORT) || 4000;

app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`Climate review backend listening on http://localhost:${port}`);
});

// Sweep for reviews whose randomized publish delay has elapsed.
setInterval(() => {
  promoteDuePublications().catch((err) => {
    // eslint-disable-next-line no-console
    console.error("Failed to promote due publications:", err);
  });
}, 60 * 1000);
