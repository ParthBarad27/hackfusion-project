// Middleware to capture raw body for webhook signature verification
const rawBodyParser = (req, res, next) => {
  req.rawBody = '';
  
  req.on('data', chunk => {
    req.rawBody += chunk.toString();
  });
  
  req.on('end', () => {
    try {
      req.body = JSON.parse(req.rawBody);
    } catch (error) {
      req.body = {};
    }
    next();
  });
};

module.exports = { rawBodyParser };
