import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy · Buyer desk",
  description: "What the buyer desk stores, and how to delete an account.",
};

export default function PrivacyPage() {
  return (
    <main className="main stack">
      <h1>Privacy</h1>
      <p>
        The buyer desk stores the details you enter so retailers, wholesalers, and standards bodies can post
        requirements and reference prices.
      </p>
      <p>
        We store your mobile number, name, organisation, district, and state. Requirements you post and prices you
        publish are saved on that account. Farmer accounts keep the crops they enter.
      </p>
      <p>
        If you allow location, the browser uses it only to fill the district and state. The map position is not saved.
      </p>
      <p>
        Delete account removes the name, mobile number, requirements, and prices saved on that account. Sign in, then
        choose Delete account.
      </p>
      <p>
        <Link href="/login">Sign in</Link>
      </p>
    </main>
  );
}
