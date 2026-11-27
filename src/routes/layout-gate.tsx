import { component$, Slot } from "@builder.io/qwik";

// Bare layout for the login page: no store header, footer or catalog.
export default component$(() => <Slot />);
