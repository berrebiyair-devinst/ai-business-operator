import { useState } from "react";
import type { FormEvent } from "react";

type Service = {
  id: string;
  name: string;
  description: string | null;
  price: string;
};

type Props = {
  token: string;
  onCreated: (service: Service) => void;
};

export default function ServicesManager({
  token,
  onCreated,
}: Props) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    setError("");
    setSuccess("");

    const rawPrice = price.trim().replace(",", ".");

    if (!/^\d{1,10}(\.\d{1,2})?$/.test(rawPrice) ||
        Number(rawPrice) <= 0) {
      setError("Enter a valid price, e.g. 2500.00");
      return;
    }

    const [whole, decimals = ""] = rawPrice.split(".");
    const normalizedPrice =
      `${whole}.${decimals.padEnd(2, "0")}`;

    setSaving(true);

    try {
      const response = await fetch("/api/services", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          price: normalizedPrice,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.service) {
        throw new Error(
          data.message || "Unable to create service."
        );
      }

      onCreated(data.service);

      setName("");
      setDescription("");
      setPrice("");
      setSuccess("Service created successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Request failed."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      style={{
        marginBottom: 28,
        paddingBottom: 28,
        borderBottom: "1px solid #e5e7eb",
      }}
    >
      <h2>Add service</h2>
      <p className="bo-page-description">
        Add a service and its price to your catalog.
      </p>

      <form className="bo-form" onSubmit={handleSubmit}>
        <label htmlFor="service-name">Service name</label>
        <input
          id="service-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Website Development"
          maxLength={120}
          required
        />

        <label htmlFor="service-description">
          Description
        </label>
        <input
          id="service-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Complete business website"
          maxLength={1000}
        />

        <label htmlFor="service-price">
          Price (ILS)
        </label>
        <input
          id="service-price"
          type="text"
          inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="2500.00"
          required
        />

        <button type="submit" disabled={saving || !name.trim() || !price.trim()}>
          {saving ? "Saving..." : "Add service"}
        </button>
      </form>

      {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
      {success && <p role="status" style={{ color: "#047857" }}>{success}</p>}
    </div>
  );
}
