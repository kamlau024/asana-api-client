import { startFakeAsana } from "./fake-asana";

const { url } = await startFakeAsana(Number(process.env.FAKE_ASANA_PORT ?? 3201));
console.log(`Fake Asana is listening at ${url}`);
