import NodeCache from "node-cache";
// 60s TTL Cache
export const cache60 = new NodeCache({ stdTTL: 60, checkperiod: 60 });

const cacheMiddleware = (req, res, next) => {
  const key = req.originalUrl;
  const cachedResponse = cache60.get(key);

  if (cachedResponse) {
    return res.send(cachedResponse);
  } else {
    res.originalSend = res.send;
    res.send = (body) => {
      cache60.set(key, body);
      res.originalSend(body);
    };
    next();
  }
};

export default cacheMiddleware;