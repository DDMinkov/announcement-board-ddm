import express from 'express';
import { PrismaClient } from './generated/prisma/index.js';

const app = express();
const prisma = new PrismaClient();
const PORT = 3000;

const categoryNames = {
  sale: 'Продаж',
  service: 'Послуги',
  job: 'Робота',
  other: 'Інше'
};

// Хелпер для форматування дати в шаблонах
const formatDate = (dateString) => {
  const date = new Date(dateString);
  return date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });
};

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.set('view engine', 'ejs');

// Головна сторінка (Список, Пошук, Сортування, Пагінація)
app.get('/', async (req, res, next) => {
  try {
    const { search, sort = 'newest', page = 1 } = req.query;
    const perPage = 10;
    const pageNum = Math.max(1, Number(page) || 1);
    const skip = (pageNum - 1) * perPage;

    // Динамічний об'єкт фільтрації (пошук без урахування регістру)
    const where = {};
    if (search && search.trim() !== '') {
      where.title = {
        contains: search.trim()
      };
    }

    const orderBy = {
      createdAt: sort === 'oldest' ? 'asc' : 'desc'
    };

    const [announcements, total] = await Promise.all([
      prisma.announcement.findMany({
        where,
        orderBy,
        skip,
        take: perPage
      }),
      prisma.announcement.count({ where })
    ]);

    const totalPages = Math.ceil(total / perPage);

    res.render('index', {
      announcements,
      search: search || '',
      sort,
      currentPage: pageNum,
      totalPages,
      categoryNames,
      formatDate
    });
  } catch (error) {
    next(error);
  }
});

app.get('/announcements', (req, res) => {
  res.render('new', { errors: {}, data: null });
});

app.post('/announcements', async (req, res, next) => {
  try {
    const { title, description, price, category, contactInfo } = req.body;
    const errors = {};

    if (!title || title.trim().length < 5) {
      errors.title = 'Назва має бути не менше 5 символів';
    } else if (title.trim().length > 100) {
      errors.title = 'Назва не повинна перевищувати 100 символів';
    }

    if (!description || description.trim().length < 10) {
      errors.description = 'Опис має бути не менше 10 символів';
    }

    const validCategories = ['sale', 'service', 'job', 'other'];
    if (!category || !validCategories.includes(category)) {
      errors.category = 'Оберіть коректну категорію';
    }

    const numericPrice = Number(price);
    if (!price || isNaN(numericPrice) || numericPrice <= 0) {
      errors.price = 'Ціна має бути додатним числом';
    }

    if (!contactInfo || contactInfo.trim().length < 5) {
      errors.contactInfo = 'Контактна інформація має бути не менше 5 символів';
    }

    if (Object.keys(errors).length > 0) {
      return res.render('new', { errors, data: req.body });
    }

    const newAnnouncement = await prisma.announcement.create({
      data: {
        title: title.trim(),
        description: description.trim(),
        price: numericPrice,
        category,
        contactInfo: contactInfo.trim()
      }
    });

    res.redirect(`/announcements/${newAnnouncement.id}`);
  } catch (error) {
    next(error);
  }
});

app.get('/announcements/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (isNaN(id)) {
      return res.status(404).render('404');
    }

    const announcement = await prisma.announcement.findUnique({
      where: { id }
    });

    if (!announcement) {
      return res.status(404).render('404');
    }

    res.render('announcement', {
      announcement,
      categoryNames,
      formatDate
    });
  } catch (error) {
    next(error);
  }
});

app.delete('/announcements/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (isNaN(id)) {
      return res.status(400).end();
    }

    await prisma.announcement.delete({
      where: { id }
    });

    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.use((req, res) => {
  res.status(404).render('404');
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('error');
});

app.listen(PORT, () => {
  console.log(`Server running: http://localhost:${PORT}`);
});