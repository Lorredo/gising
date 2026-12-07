package io.github.lorredo.parapo;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** The native stop check that rings when the WebView is asleep. */
public class StopWatchTest {

    private ParaPoPlugin.StopWatch watch() {
        return new ParaPoPlugin.StopWatch(14.55, 121.02, 500f);
    }

    @Test
    public void ringsAfterTwoReadingsInsideOnceItWasOutside() {
        ParaPoPlugin.StopWatch w = watch();
        assertFalse(w.step(2000f));
        assertFalse(w.step(400f));
        assertTrue(w.step(300f));
    }

    @Test
    public void neverRingsIfTheTripStartedInsideAndStayedThere() {
        ParaPoPlugin.StopWatch w = watch();
        for (int i = 0; i < 10; i++) assertFalse(w.step(100f));
    }

    @Test
    public void startedInsideThenLeftThenCameBackRings() {
        ParaPoPlugin.StopWatch w = watch();
        assertFalse(w.step(100f));
        assertFalse(w.step(900f));
        assertFalse(w.step(450f));
        assertTrue(w.step(420f));
    }

    @Test
    public void oneGlitchInsideDoesNotRing() {
        ParaPoPlugin.StopWatch w = watch();
        assertFalse(w.step(3000f));
        assertFalse(w.step(200f));
        assertFalse(w.step(3000f));
        assertFalse(w.step(200f));
        assertTrue(w.step(200f));
    }

    @Test
    public void theEdgeOfTheRadiusCountsAsInside() {
        ParaPoPlugin.StopWatch w = watch();
        assertFalse(w.step(501f));
        assertFalse(w.step(500f));
        assertTrue(w.step(500f));
    }
}
