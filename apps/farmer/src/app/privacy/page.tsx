import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy · Farmer market",
  description: "What Farmer market stores, and how to delete an account.",
};

export default function PrivacyPage() {
  return (
    <main className="main stack">
      <h1>Privacy</h1>
      <p>
        Farmer market stores the details you enter so farmers and buyers can see reference prices and requirements.
      </p>
      <p>
        We store your mobile number, name, district, and state. A buyer account also stores the organisation name.
        Farmers can save the crops they sell. Buyers can save the requirements they post. A standards body can publish
        reference prices under that account.
      </p>
      <p>
        If you allow location, the phone or browser uses it only to fill the district and state. The map position is not saved.
        Voice search listens for a crop name on the device. The recording is not stored.
      </p>
      <p>
        The phone app shows Google AdMob banners. Those ads are requested without building a profile of you.
      </p>
      <p>
        Delete account removes the name, mobile number, crops, requirements, and prices saved on that account.
        Sign in, then choose Delete account. On the phone it is at the top of the screen, next to Sign out.
      </p>
      <p>
        <Link href="/login">Sign in</Link>
      </p>
    </main>
  );
}
