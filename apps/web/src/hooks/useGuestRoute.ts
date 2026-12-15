import { useOutletContext } from "react-router";

export type GuestRouteContext = {
  /**
   * Keeps the page mounted even once there's a session. "Probar la demo" signs in first and
   * loads the sample data next: without this, the redirect would show an empty account for a
   * moment, and the page couldn't report a failure while loading the data.
   */
  holdRedirect: (hold: boolean) => void;
};

/** For pages under GuestRoute (login and sign-up). */
export const useGuestRoute = () => useOutletContext<GuestRouteContext>();
