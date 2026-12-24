import { WonPetsAlert, toast } from '../components/WonPetsAlert';

/** The "delete this pet?" confirmation shared by the dashboard and the Pets page. */
export async function confirmDeletePet(pet: { id: string; name: string }, deletePet: (id: string) => Promise<boolean>) {
  const res = await WonPetsAlert.delete(
    `Delete ${pet.name}?`,
    `${pet.name}'s profile will be removed and its QR code will stop working. Past appointments and medical records are kept for your vets.`,
    { confirmText: 'Yes, delete' },
  );
  if (!res.isConfirmed) return;
  if (await deletePet(pet.id)) toast.success(`${pet.name} was deleted`);
}
