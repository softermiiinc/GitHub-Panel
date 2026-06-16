import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import { prisma } from "./db";
import { cacheOrgRole } from "./roles";
import { Octokit } from "@octokit/rest";
import "@/types";

const ALLOWED_USERS = (process.env.ALLOWED_GITHUB_USERS || "")
  .split(",")
  .map((u) => u.trim().toLowerCase());

const AUTO_ADMIN_USERS = (process.env.AUTO_ADMIN_USERS || "")
  .split(",")
  .map((u) => u.trim().toLowerCase())
  .filter(Boolean);

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET,
  // Required behind reverse proxies/load balancers where host may be rewritten.
  trustHost: true,
  providers: [
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID,
      clientSecret: process.env.AUTH_GITHUB_SECRET,
    }),
  ],
  callbacks: {
    async signIn({ profile }) {
      const username = (profile?.login as string | undefined)?.toLowerCase();
      if (!username || !ALLOWED_USERS.includes(username)) {
        // Log failed login attempt (fire-and-forget, no FK dependency)
        console.error(`[auth] Login denied for: ${username || "unknown"}`);
        return false;
      }

      // Upsert PanelUser for audit log foreign keys
      await prisma.panelUser.upsert({
        where: { githubUsername: username },
        update: {
          email: profile?.email ?? undefined,
          name: (profile?.name as string) ?? undefined,
          lastLoginAt: new Date(),
        },
        create: {
          githubUsername: username,
          email: profile?.email ?? undefined,
          name: (profile?.name as string) ?? undefined,
          role: AUTO_ADMIN_USERS.includes(username) ? "admin" : "viewer",
          lastLoginAt: new Date(),
        },
      });

      // Pre-cache GitHub org role for RBAC
      try {
        if (process.env.GITHUB_PAT && process.env.GITHUB_ORG) {
          const octokit = new Octokit({ auth: process.env.GITHUB_PAT });
          const { data } = await octokit.rest.orgs.getMembershipForUser({
            org: process.env.GITHUB_ORG,
            username,
          });
          cacheOrgRole(username, data.role);
        }
      } catch {
        cacheOrgRole(username, "member");
      }

      return true;
    },
    async session({ session, token }) {
      if (token.githubUsername) {
        session.user.githubUsername = token.githubUsername as string;
      }
      if (token.panelUserId) {
        session.user.id = token.panelUserId as string;
      }
      return session;
    },
    async jwt({ token, profile }) {
      if (profile) {
        token.githubUsername = profile.login as string;
        // Look up the PanelUser id
        const panelUser = await prisma.panelUser.findUnique({
          where: { githubUsername: (profile.login as string).toLowerCase() },
          select: { id: true },
        });
        if (panelUser) {
          token.panelUserId = panelUser.id;
        }
      }
      return token;
    },
  },
  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60, // 8 hours
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
});
