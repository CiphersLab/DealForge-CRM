import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { BASE_PATH, withBasePath } from '@/lib/base-path';
import { ALL_ROLES } from '@/lib/permissions';
import type { Role } from '@/types/crm';

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  basePath: `${BASE_PATH}/api/auth`,
  session: { strategy: 'jwt' },
  pages: {
    signIn: withBasePath('/login'),
  },
  providers: [
    Credentials({
      name: 'Email and Password',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const email = typeof credentials?.email === 'string' ? credentials.email.trim().toLowerCase() : '';
        const password = typeof credentials?.password === 'string' ? credentials.password : '';
        if (!email || !password) return null;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user || !user.passwordHash || user.status !== 'ACTIVE') return null;

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.avatar ?? null,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async redirect({ url, baseUrl }) {
      const origin = new URL(baseUrl).origin;
      if (url.startsWith('/')) return `${origin}${withBasePath(url)}`;
      if (new URL(url).origin === origin) return url;
      return `${origin}${BASE_PATH || '/'}`;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        if (typeof token.id === 'string') session.user.id = token.id;
        if (ALL_ROLES.includes(token.role as Role)) session.user.role = token.role as Role;
      }
      return session;
    },
  },
});
