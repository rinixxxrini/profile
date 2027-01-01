// profile.json으로 index.html을 다시 만듭니다: node build.js
const fs = require('fs');
fs.writeFileSync('index.html', require('./render.js').page(JSON.parse(fs.readFileSync('profile.json', 'utf8')), 'https://rinixxxrini.github.io/profile/'));
