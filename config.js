const fs = require('fs');
const DATA_FILE = './data.json';

const loadData = () => {
  try {
    if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, '{}');
    const content = fs.readFileSync(DATA_FILE, 'utf-8');
    return content ? JSON.parse(content) : {};
  } catch (e) {
    console.error('❌ JSON Data Error - Resetting to empty');
    return { tournaments: {}, warnings: {} };
  }
};

const saveData = (data) => {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
};

module.exports = { loadData, saveData };
