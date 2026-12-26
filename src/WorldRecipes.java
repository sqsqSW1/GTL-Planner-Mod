package gtl.planner;

import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import net.minecraft.client.Minecraft;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.crafting.RecipeManager;
import net.minecraftforge.registries.ForgeRegistries;

/** One immutable ID + item-tag snapshot per client recipe sync. Never read the world on the solver thread. */
final class WorldRecipes {
    private static final WorldRecipes OFFLINE=new WorldRecipes(null);
    private static WeakReference<RecipeManager> owner=new WeakReference<>(null);
    private static WorldRecipes snapshot=OFFLINE;
    private final ResourceLocation[] ids;
    private final Map<String,List<String>> itemTags;

    private WorldRecipes(RecipeManager manager){
        if(manager==null){
            ids=null;
            itemTags=Map.of();
        }else{
            ids=manager.m_44073_().toArray(ResourceLocation[]::new);
            itemTags=captureItemTags();
        }
    }

    private static Map<String,List<String>> captureItemTags(){
        var tagMgr=ForgeRegistries.ITEMS.tags();
        if(tagMgr==null)return Map.of();
        var out=new HashMap<String,List<String>>();
        tagMgr.stream().forEach(tag->{
            if(tag.size()<2)return;
            var tagId=tag.getKey().f_203868_().toString();
            var members=new ArrayList<String>(tag.size());
            tag.stream().forEach(item->{
                var key=ForgeRegistries.ITEMS.getKey(item);
                if(key!=null)members.add(key.toString());
            });
            if(members.size()>=2)out.put(tagId,List.copyOf(members));
        });
        return out;
    }

    // Client thread. Manager identity covers world switches, the Forge event
    // also covers a second sync into the very same manager.
    static WorldRecipes capture(){
        var level=Minecraft.m_91087_().f_91073_;
        if(level==null)return OFFLINE;
        var manager=level.m_7465_();
        if(owner.get()!=manager){
            snapshot=new WorldRecipes(manager);
            owner=new WeakReference<>(manager);
        }
        return snapshot;
    }

    static void invalidate(){
        owner.clear();
        snapshot=OFFLINE;
    }

    // Solver thread. Only missing IDs cross the JSON bridge.
    List<String> missing() throws java.io.IOException {
        if(ids==null)return List.of();
        var loaded=new HashSet<String>(ids.length*4/3+1);
        for(var id:ids)loaded.add(id.toString());
        return RuntimeEngine.resource("data/recipe-ids.txt").lines().filter(id->!loaded.contains(id)).toList();
    }

    Map<String,List<String>> tags(){
        return itemTags;
    }
}
