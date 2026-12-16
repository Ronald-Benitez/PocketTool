import { useSQLiteContext } from 'expo-sqlite';

import { mapDatabaseError } from '@/src/db/errors';
import { withExclusiveTransaction } from '@/src/db/transaction';
import { bagTotalCents } from '@/src/domain/bags/totals';
import { ORM, useORM } from '@/src/orm';
import type { Bag, BagItem, Insertable, UpdateEntity } from '@/src/interfaces/schema';
import {
  bagInputSchema,
  bagItemInputSchema,
  bagItemUpdateSchema,
  bagUpdateSchema,
} from '@/src/validation/entities';

export type BagSummary = Bag & {
  itemCount: number;
  totalCents: number;
};

export type BagDetail = {
  bag: Bag;
  items: BagItem[];
  totalCents: number;
};

export const useBagsRepository = () => {
  const db = useSQLiteContext();
  const bagsOrm = useORM('Bags');
  const itemsOrm = useORM('BagItems');

  const fetchBags = async (): Promise<Bag[]> =>
    bagsOrm.order('id', 'ASC').getAll();

  const fetchBagById = async (id: number): Promise<Bag | null> =>
    bagsOrm.getById(id);

  const fetchLastBag = async (): Promise<Bag | null> =>
    bagsOrm.order('id', 'DESC').first();

  const fetchItems = async (bagId: number): Promise<BagItem[]> =>
    itemsOrm.where('bag_id', bagId).order('id', 'ASC').getAll();

  const fetchItemById = async (id: number): Promise<BagItem | null> =>
    itemsOrm.getById(id);

  const fetchBagSummaries = async (): Promise<BagSummary[]> => {
    try {
      const [bags, items] = await Promise.all([
        fetchBags(),
        itemsOrm.getAll(),
      ]);
      const grouped = new Map<number, BagItem[]>();
      for (const item of items) {
        if (item.bag_id == null) continue;
        const list = grouped.get(item.bag_id) ?? [];
        list.push(item);
        grouped.set(item.bag_id, list);
      }
      return bags.map((bag) => {
        const bagItems = bag.id == null ? [] : grouped.get(bag.id) ?? [];
        return {
          ...bag,
          itemCount: bagItems.length,
          totalCents: bagTotalCents(bagItems),
        };
      });
    } catch (error) {
      throw mapDatabaseError(error, 'Could not load bags');
    }
  };

  const fetchBagDetail = async (id: number): Promise<BagDetail | null> => {
    try {
      const [bag, items] = await Promise.all([fetchBagById(id), fetchItems(id)]);
      if (!bag) return null;
      return {
        bag,
        items,
        totalCents: bagTotalCents(items),
      };
    } catch (error) {
      throw mapDatabaseError(error, 'Could not load the bag');
    }
  };

  const addBag = async (bag: Insertable<Bag>): Promise<number> => {
    try {
      return await bagsOrm.insert(bagInputSchema.parse(bag));
    } catch (error) {
      throw mapDatabaseError(error, 'Could not create the bag');
    }
  };

  const editBag = async (id: number, patch: UpdateEntity<Bag>): Promise<void> => {
    try {
      await bagsOrm.update(id, bagUpdateSchema.parse(patch));
    } catch (error) {
      throw mapDatabaseError(error, 'Could not update the bag');
    }
  };

  const deleteBag = async (id: number): Promise<void> => {
    try {
      await withExclusiveTransaction(db, async (txn) => {
        const items = new ORM<'BagItems'>(txn, 'BagItems');
        const bags = new ORM<'Bags'>(txn, 'Bags');
        await items.deleteWhere('bag_id', id);
        await bags.delete(id);
      });
    } catch (error) {
      throw mapDatabaseError(error, 'Could not delete the bag');
    }
  };

  const addItem = async (item: Insertable<BagItem>): Promise<number> => {
    try {
      return await itemsOrm.insert(bagItemInputSchema.parse(item));
    } catch (error) {
      throw mapDatabaseError(error, 'Could not add the value');
    }
  };

  const editItem = async (
    id: number,
    patch: UpdateEntity<BagItem>
  ): Promise<void> => {
    try {
      await itemsOrm.update(id, bagItemUpdateSchema.parse(patch));
    } catch (error) {
      throw mapDatabaseError(error, 'Could not update the value');
    }
  };

  const deleteItem = async (id: number): Promise<void> => {
    try {
      await itemsOrm.delete(id);
    } catch (error) {
      throw mapDatabaseError(error, 'Could not delete the value');
    }
  };

  return {
    fetchBags,
    fetchBagById,
    fetchLastBag,
    fetchItems,
    fetchItemById,
    fetchBagSummaries,
    fetchBagDetail,
    addBag,
    editBag,
    deleteBag,
    addItem,
    editItem,
    deleteItem,
  };
};

export type BagsRepository = ReturnType<typeof useBagsRepository>;
