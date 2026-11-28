// Prints S2_LAYOUT as JSON for tools/make_session_two_art.py.
import {installMock} from "./mock-foundry.mjs";
installMock();
const {S2_LAYOUT} = await import("../../scripts/session-two.mjs");
console.log(JSON.stringify(S2_LAYOUT));
