import { api } from "./api";

const PAGE_LIMIT = 10;

export function founderInterestsQuery(page) {
  return {
    queryKey: ["founder", "interests", page],
    queryFn: async () => {
      const res = await api.get(
        `/founder/interests?page=${page}&limit=${PAGE_LIMIT}`
      );
      if (res.error) throw res.error;
      return { items: res.data ?? [], meta: res.meta };
    },
  };
}
