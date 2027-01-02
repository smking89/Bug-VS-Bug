// The test tools are only in builds made with EXPO_PUBLIC_TEST_TOOLS=1: koba's own runs (a line in
// .env.local, which git leaves out) and the private preview. Store builds never set it.
export const TEST_TOOLS = process.env.EXPO_PUBLIC_TEST_TOOLS === '1';
/** What the tools have changed about how battles run. */
export const testing = { speed: 1, showSpeed: false, /** The arena paints creatures without their shadow and rim, to see what those cost. */ plain: false };
