import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { connectDB } from '../db/connection.js';``

const router = Router();

// 1. Create explicit collection "books" with validation rule[cite: 1]
router.post('/collection/books', async (req, res) => {
  try {
    const db = await connectDB();
    await db.createCollection('books', {
      validator: {
        $jsonSchema: {
          bsonType: 'object',
          required: ['title'],
          properties: {
            title: {
              bsonType: 'string',
              minLength: 1,
              description: 'title must be a non-empty string'
            }
          }
        }
      }
    });
    res.json({ ok: 1 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Create implicit collection "authors"[cite: 1]
router.post('/collection/authors', async (req, res) => {
  try {
    const db = await connectDB();
    const result = await db.collection('authors').insertOne(req.body);
    res.json({
      acknowledged: result.acknowledged,
      insertedId: result.insertedId
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Create capped collection "logs" (1MB limit)[cite: 1]
router.post('/collection/logs/capped', async (req, res) => {
  try {
    const db = await connectDB();
    await db.createCollection('logs', {
      capped: true,
      size: 1024 * 1024
    });
    res.json({ ok: 1 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Create index on title field in books[cite: 1]
router.post('/collection/books/index', async (req, res) => {
  try {
    const db = await connectDB();
    const indexName = await db.collection('books').createIndex({ title: 1 });
    res.send(indexName);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. Insert one document into books[cite: 1]
router.post('/books', async (req, res) => {
  try {
    const db = await connectDB();
    const result = await db.collection('books').insertOne(req.body);
    res.json({
      acknowledged: result.acknowledged,
      insertedId: result.insertedId
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Insert multiple documents into books[cite: 1]
router.post('/books/batch', async (req, res) => {
  try {
    const db = await connectDB();
    const books = Array.isArray(req.body) ? req.body : req.body.books;
    const result = await db.collection('books').insertMany(books);
    res.json({
      acknowledged: result.acknowledged,
      insertedIds: result.insertedIds
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 7. Insert a new log into logs collection[cite: 1]
router.post('/logs', async (req, res) => {
  try {
    const db = await connectDB();
    const logData = { ...req.body };
    if (logData.book_id) {
      logData.book_id = new ObjectId(logData.book_id);
    }
    const result = await db.collection('logs').insertOne(logData);
    res.json({
      acknowledged: result.acknowledged,
      insertedId: result.insertedId
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 8. Update book year by title parameter[cite: 1]
router.patch('/books/:title', async (req, res) => {
  try {
    const db = await connectDB();
    const result = await db.collection('books').updateOne(
      { title: req.params.title },
      { $set: { year: req.body.year } }
    );
    res.json({
      acknowledged: result.acknowledged,
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9. Find book by title (query param)[cite: 1]
router.get('/books/title', async (req, res) => {
  try {
    const db = await connectDB();
    const book = await db.collection('books').findOne({ title: req.query.title });
    res.json(book);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 10. Find books in a specific year range[cite: 1]
router.get('/books/year', async (req, res) => {
  try {
    const db = await connectDB();
    const fromYear = parseInt(req.query.from);
    const toYear = parseInt(req.query.to);
    const books = await db.collection('books').find({
      year: { $gte: fromYear, $lte: toYear }
    }).toArray();
    res.json(books);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 11. Find books containing specific genre[cite: 1]
router.get('/books/genre', async (req, res) => {
  try {
    const db = await connectDB();
    const books = await db.collection('books').find({
      genres: req.query.genre
    }).toArray();
    res.json(books);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 12. Skip first 2, limit to 3, sorted by year descending[cite: 1]
router.get('/books/skip-limit', async (req, res) => {
  try {
    const db = await connectDB();
    const books = await db.collection('books').find()
      .sort({ year: -1 })
      .skip(2)
      .limit(3)
      .toArray();
    res.json(books);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 13. Find books where year field is stored as integer[cite: 1]
router.get('/books/year-integer', async (req, res) => {
  try {
    const db = await connectDB();
    const books = await db.collection('books').find({
      year: { $type: 'int' }
    }).toArray();
    res.json(books);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 14. Find books excluding specific genres[cite: 1]
router.get('/books/exclude-genres', async (req, res) => {
  try {
    const db = await connectDB();
    const genresToExclude = req.query.genres ? req.query.genres.split(',') : ['Horror', 'Sci-Fi'];
    const books = await db.collection('books').find({
      genres: { $nin: genresToExclude }
    }).toArray();
    res.json(books);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 15. Delete books published before specified year[cite: 1]
router.delete('/books/before-year', async (req, res) => {
  try {
    const db = await connectDB();
    const yearLimit = parseInt(req.query.year);
    const result = await db.collection('books').deleteMany({
      year: { $lt: yearLimit }
    });
    res.json({
      acknowledged: result.acknowledged,
      deletedCount: result.deletedCount
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 16. Aggregation: Filter year > specified year and sort year descending[cite: 1]
router.get('/books/aggregate1', async (req, res) => {
  try {
    const db = await connectDB();
    const yearLimit = parseInt(req.query.year) || 2000;
    const books = await db.collection('books').aggregate([
      { $match: { year: { $gt: yearLimit } } },
      { $sort: { year: -1 } }
    ]).toArray();
    res.json(books);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 17. Aggregation: Filter year > specified year, project title, author, year[cite: 1]
router.get('/books/aggregate2', async (req, res) => {
  try {
    const db = await connectDB();
    const yearLimit = parseInt(req.query.year) || 2000;
    const books = await db.collection('books').aggregate([
      { $match: { year: { $gt: yearLimit } } },
      { $project: { _id: 0, title: 1, author: 1, year: 1 } }
    ]).toArray();
    res.json(books);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 18. Aggregation: Unwind genres array[cite: 1]
router.get('/books/aggregate3', async (req, res) => {
  try {
    const db = await connectDB();
    const result = await db.collection('books').aggregate([
      { $unwind: '$genres' },
      { $project: { _id: 0, title: 1, genres: 1 } }
    ]).toArray();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 19. Aggregation: Join logs with books[cite: 1]
router.get('/books/aggregate4', async (req, res) => {
  try {
    const db = await connectDB();
    const result = await db.collection('logs').aggregate([
      {
        $lookup: {
          from: 'books',
          localField: 'book_id',
          foreignField: '_id',
          as: 'book_details'
        }
      },
      {
        $project: {
          _id: 0,
          action: 1,
          book_details: {
            $map: {
              input: '$book_details',
              as: 'book',
              in: {
                title: '$$book.title',
                author: '$$book.author',
                year: '$$book.year'
              }
            }
          }
        }
      }
    ]).toArray();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;