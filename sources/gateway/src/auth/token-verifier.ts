import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import type { TokenVerifier, UserIdentity } from "../types.js";

/**
 * PATTERN: Adapter — Firebase Admin decoded tokens are adapted to the
 * transport-agnostic UserIdentity used by the gateway.
 */
export class FirebaseTokenVerifier implements TokenVerifier {
  constructor(private readonly projectId: string) {}

  async verify(token: string): Promise<UserIdentity> {
    const app = getApps().length
      ? getApps()[0]!
      : initializeApp({ credential: applicationDefault(), projectId: this.projectId });

    const decoded = await getAuth(app).verifyIdToken(token);
    return {
      id: decoded.uid,
      email: decoded.email ?? "",
      name: (decoded.name as string | undefined) ?? decoded.email ?? "Usuario",
      picture: (decoded.picture as string | undefined) ?? "",
    };
  }
}

/** Local-only verifier. Never enabled by default. */
export class DevTokenVerifier implements TokenVerifier {
  constructor(private readonly user: UserIdentity) {}

  async verify(token: string): Promise<UserIdentity> {
    if (token !== "local-dev-token") {
      throw new Error("invalid dev token");
    }
    return this.user;
  }
}
