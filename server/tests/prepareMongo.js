// Resolve the MongoDB binary before Jest starts its timed database hooks.
const { MongoBinary } = require('mongodb-memory-server');

MongoBinary.getPath().catch((error) => {
  console.error('Could not prepare MongoDB for testing:', error.message);
  process.exitCode = 1;
});
