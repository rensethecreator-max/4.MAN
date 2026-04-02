import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import session from "express-session";
import connectPg from "connect-pg-simple";
import type { Express, RequestHandler } from "express";

export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000;
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: true,
    ttl: sessionTtl / 1000, // connect-pg-simple expects seconds
    tableName: "sessions",
  });
  return session({
    secret: process.env.SESSION_SECRET || "dev-secret-change-in-prod",
    resave: false,
    saveUninitialized: false,
    store: sessionStore,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: sessionTtl,
      sameSite: process.env.NODE_ENV === "production" ? "strict" : "lax",
    },
  });
}

export function setupAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getSession());
  app.use(passport.initialize());
  app.use(passport.session());

  passport.serializeUser((user: any, done) => done(null, user.id || user.email));
  passport.deserializeUser(async (id: string, done) => {
    done(null, { id, email: id } as any);
  });

  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    passport.use(new GoogleStrategy({
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: `${process.env.APP_URL || "http://localhost:5000"}/api/auth/google/callback`,
    }, async (accessToken, refreshToken, profile, done) => {
      const user = {
        id: profile.id,
        email: profile.emails?.[0]?.value || "",
        name: profile.displayName,
        firstName: profile.name?.givenName || "",
        lastName: profile.name?.familyName || "",
        avatar: profile.photos?.[0]?.value || "",
        profileImageUrl: profile.photos?.[0]?.value || "",
        role: "admin",
      };
      return done(null, user as any);
    }));
  }

  app.get("/api/login", (req, res) => {
    if (process.env.GOOGLE_CLIENT_ID) res.redirect("/api/auth/google");
    else res.redirect("/login");
  });

  app.get("/api/auth/google", passport.authenticate("google", { scope: ["profile", "email"] }));

  app.get("/api/auth/google/callback",
    passport.authenticate("google", { failureRedirect: "/login?error=auth_failed" }),
    (req, res) => res.redirect("/dashboard")
  );

  app.get("/api/callback", (req, res) => {
    res.redirect("/dashboard");
  });

  app.get("/api/logout", (req, res) => {
    req.logout(() => res.redirect("/"));
  });

  app.get("/api/auth/user", (req, res) => {
    if (req.isAuthenticated()) res.json(req.user);
    else res.status(401).json({ error: "Not authenticated" });
  });
}

export const isAuthenticated: RequestHandler = async (req, res, next) => {
  if (req.isAuthenticated()) return next();
  res.status(401).json({ message: "Unauthorized" });
};
