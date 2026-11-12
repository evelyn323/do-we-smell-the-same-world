# Exploring the Data

This is a starter article. Replace the text and sample dataset with your own work.

## A Vega-Lite Scatterplot

The interactive scatterplot below uses **Vega-Lite**. Select a category in its legend to highlight it.

<div class="visualization" data-viz="scatterplot"></div>

## A D3 Bar Chart

The next chart is rendered with **D3** using the same CSV dataset.

<div class="visualization" data-viz="bar-chart"></div>


# Do we smell the same world? 
Two people encounter same odor but describe or evaluate it differently. introduce study and central question.

people smell same thing, but differ in how pleasant then find it and how they describe it.  introduce dataset we are using. 

camphor, eucalyptol, eugenol, maltol, and benzaldehyde

# Do we agree on what smells pleasant?

Use the arrows to rank these five odors from most pleasant at the top to least pleasant at the bottom. Each odor includes three common descriptions from study participants (excluding descriptors "pleasant" and "unpleasant", since that'd give too much away). When you’re ready, reveal the ratings to compare your order with the study’s ranking.

<div class="visualization" data-viz="odor-ranking"></div> 

Was anything surprising? But the average rating doesn't tell the whole story. Camphor, for example, has an average 56.3/100 pleasantness, but that doesn't necessarily mean it has a neutral pleasantness. In fact, it has a standard deviation of 32.8 across 165 ratings.  

Choose a chemical to see how participants rated it. Which smells drew the most varied reactions? 

<div class="visualization" data-viz="pleasantness-histograms"></div>


transition: people disagree about how pleasant the same chemical smells. but maybe they're also interpreting the smell differently.

# What does the same odor smell like to different people?

participants didn't simply rate odors numerically. they also described them in their own words. 

Click chemical or description nodes to select them. Use **OR** to show connections to any selected node on each side. Use **AND** to find descriptions shared by all selected chemicals or chemicals shared by all selected descriptions. When you select nodes on both sides, each connection must pass both sides’ filters. Scroll either column to bring nodes into view, and hover over a line to see how many participants made that connection. By default, the columns list only nodes with matching connections. Turn on **Show all nodes** to browse every node. Drag a node within its column or use **Alt + ↑/↓** to move it. **Reset** restores the original order.

<div class="visualization" data-viz="odor-description-network"></div>

{insert narrative regarding this visual. maybe something about how camphor and eucalyptol have 109 shared descriptors, but only 84 overlap for both (the rest only apply to one)}

TODO: add a minimum respondent percentage threshold? 

transition: some words describe sensory qualities, other refer to familiar objects or experiences. like mint or christmas. these are different ways of making sense of the same sensation.

# How do we put smells into words?
explore the diff ways participants describe smells. readers switch between sensory descriptions (e.g. sweet, spicy), familiar products (e.g. toothpaste), and contextual association (e.g. Christmas, hospital). 

Category	Examples actually in  dataset	What it captures
1. Sensory qualities	Sweet, sour, fruity, flowery, woody, spicy, musty, bitter, fresh	What the odor smells like
2. Intensity & physical sensation	Intense, strong, weak, stinging, biting, sharp, mild, pungent	How strong or physically noticeable it is
3. Food & plant associations	Lemon, vanilla, almond, banana, cinnamon, rose, eucalyptus, clove, mint	Recognizable natural sources and foods
4. Products & materials	Soap, perfume, toothpaste, disinfectant, cleaning agent, rubber, paint, chewing gum	Familiar manufactured objects and products
5. Places & experiences	Christmassy, hospital, dentist, woody (forest)	Settings, occasions, or situations associated with the smell
6. Evaluative judgments	Pleasant, neg-pleasant, disgusting, tasty, stinky, neutral	Whether the participant evaluates the odor positively or negatively
Other / ambiguous	Chemical, artificial, natural, old, familiar, edible	Terms that don't fit cleanly or have multiple interpretations

visual: sort some descriptors into categories. 

<div class="visualization" data-viz="odor-description-profiles"></div>

People don't always describe odors in the same way. Eugenol frequently brought to mind cloves and Christmas, while maltol was associated with sweetness and cotton candy. Although both evoked familiar foods, their descriptions differed in how often they referred to sensory qualities versus particular experiences.

maybe see if there's a meaningful pattern, like 1. certain odors evoke disproportionately more references to familiar products or experiences or 2. some odors have highly concentrated descriptive profiles. 

transition: if people associate the same odor with different things, does that tell us anything about whether they enjoy it?

# Does describing a smell similarly mean liking it similarly?

compare pairs of participants who evaluate dhte same odor.

EDA suggests that people with more overlapping descriptions also tend to give more similar pleasantness ratings.

visual: readers select an odor, then explore a scatterplot of participant pairs. x-axis = similarity of descriptions. y-axis = absolute difference in pleasantness ratings. each point: two participants who evaluated the same odor. clicking a point reveals both participants' descriptions and pleasantess ratings. readers can compare different odors and inspect pairs that agree or disagree unexpectedly. 

investigate whether descriptive similarity is associated with preference agreement. note pairwise observations aren't independent.

reveal a relationship (or lack of relationship) between descriptive and evaluative agreement. examine exceptions.

transition: return to opening question and explain what the results suggest and what they can't establish.

# Conclusion

concluding remarks, main takeaways. 

What does it mean to experience the same smell? descriptive agreement, preference agreement. note that these observational relationships don't establish causation
