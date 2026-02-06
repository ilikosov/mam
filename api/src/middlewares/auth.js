const authorize = (roles = []) => {
  return async (request, reply) => {
    await request.jwtVerify();
    if (roles.length > 0 && !roles.includes(request.user.role)) {
      reply.code(403).send({ message: 'Forbidden' });
    }
  };
};

export default authorize;
