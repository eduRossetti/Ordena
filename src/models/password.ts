import bcrypt from 'bcryptjs';

// Custo baixo em teste para a suíte não ficar lenta.
const COST = process.env.NODE_ENV === 'test' ? 4 : 12;

function hash(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, COST);
}

function compare(plainPassword: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

const password = { hash, compare };

export default password;
