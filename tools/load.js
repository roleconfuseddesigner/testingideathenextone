// Loads the game logic into Node, without any drawing code.
const fs = require('fs'), path = require('path'), vm = require('vm');
module.exports = function (...files) {
  for (const f of ['core.js', 'battle.js', 'beasts.js', ...files])
    vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../src', f), 'utf8'), { filename: f });
  return globalThis.LAB;
};
