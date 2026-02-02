import NodeCache from "node-cache";
// 60s TTL Cache
const cache = new NodeCache({ stdTTL: 10, checkperiod: 6155 });

const cacheMiddleware = (req, res, next) => {
  const key = req.originalUrl;
  const cachedResponse = cache.get(key);

  if (cachedResponse) {
    console.log(`Cache hit for ${key}`);
    return res.send(cachedResponse);
  } else {
    console.log(`Cache miss for ${key}`);
    res.originalSend = res.send;
    res.send = (body) => {
      cache.set(key, body);
      res.originalSend(body);
    };
    next();
  }
};

export default cacheMiddleware;