const express = require('express');
const cors = require('cors');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const validateRecipe = (recipe) => {
  return recipe &&
    [recipe.name, recipe.ingredients, recipe.instructions, recipe.cookTime]
      .every(value => typeof value === 'string' && value.trim() !== '');
};

const asyncRoute = handler => (req, res, next) => {
  Promise.resolve(db.ready)
    .then(() => handler(req, res, next))
    .catch(next);
};

const queryAll = (sql, params = []) => new Promise((resolve, reject) => {
  db.all(sql, params, (error, rows) => {
    if (error) {
      reject(error);
      return;
    }
    resolve(rows);
  });
});

const queryOne = (sql, params = []) => new Promise((resolve, reject) => {
  db.get(sql, params, (error, row) => {
    if (error) {
      reject(error);
      return;
    }
    resolve(row);
  });
});

const execute = (sql, params = []) => new Promise((resolve, reject) => {
  db.run(sql, params, function (error) {
    if (error) {
      reject(error);
      return;
    }
    resolve({ lastID: this.lastID, changes: this.changes });
  });
});

app.get('/api/recipes', asyncRoute(async (req, res) => {
  res.json(await queryAll('SELECT * FROM recipes ORDER BY id'));
}));

app.get('/api/recipes/:id', asyncRoute(async (req, res) => {
  const recipe = await queryOne('SELECT * FROM recipes WHERE id = ?', [req.params.id]);
  if (!recipe) {
    return res.status(404).json({ error: 'Recipe not found' });
  }
  res.json(recipe);
}));

app.post('/api/recipes', asyncRoute(async (req, res) => {
  const { name, ingredients, instructions, cookTime } = req.body || {};
  if (!validateRecipe(req.body)) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  const result = await execute(
    'INSERT INTO recipes (name, ingredients, instructions, cookTime) VALUES (?, ?, ?, ?)',
    [name, ingredients, instructions, cookTime]
  );
  const recipe = await queryOne('SELECT * FROM recipes WHERE id = ?', [result.lastID]);
  res.status(201).json(recipe);
}));

app.delete('/api/recipes/:id', asyncRoute(async (req, res) => {
  const result = await execute('DELETE FROM recipes WHERE id = ?', [req.params.id]);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Recipe not found' });
  }
  res.status(204).send();
}));

app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    port: PORT
  });
});

app.use((error, req, res, next) => {
  console.error('Recipe API request failed:', error);
  res.status(500).json({ error: 'Internal server error' });
});

if (process.env.NODE_ENV !== 'test') {
  db.ready.then(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Recipe API server running on port ${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/api/health`);
    });
  }).catch(error => {
    console.error('Failed to initialize recipe database:', error);
    db.close(() => {
      process.exitCode = 1;
    });
  });
}

module.exports = app;