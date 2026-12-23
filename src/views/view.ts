/** A page inside the shell. `destroy` runs before the next page replaces it. */
export interface View {
  destroy?(): void;
}
