// A stand-in for a scan that never finishes (a hung drive): keeps its thread busy until it is stopped.
setInterval(() => undefined, 1_000);
