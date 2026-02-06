import bcrypt from 'bcryptjs';
import prisma from '../services/prisma.js';

const authRoutes = async (fastify) => {
  fastify.post('/register', async (request, reply) => {
    const { email, password, role } = request.body;
    if (!email || !password) {
      return reply.code(400).send({ message: 'Email and password required' });
    }
    const hashed = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { email, password: hashed, role: role || 'viewer' }
    });
    reply.code(201).send({ id: user.id, email: user.email, role: user.role });
  });

  fastify.post('/login', async (request, reply) => {
    const { email, password } = request.body;
    if (!email || !password) {
      return reply.code(400).send({ message: 'Email and password required' });
    }
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return reply.code(401).send({ message: 'Invalid credentials' });
    }
    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return reply.code(401).send({ message: 'Invalid credentials' });
    }
    const token = fastify.jwt.sign({ sub: user.id, role: user.role });
    reply.send({ token });
  });
};

export default authRoutes;
