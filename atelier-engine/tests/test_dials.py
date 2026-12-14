"""
The dials he turns, against the numbers they stand for.

The boxes used to show the model's settings. Each was a real number with a real
effect and not one of them was a question a painter has, so one dial now moves
several of them, in different directions, under a name he would say.

What is checked here is the arithmetic and the ends. The ends are the part
worth checking: a dial is a promise that every position on it is usable, and
three wrong numbers reached this repository in one day by being reasoned about
instead of generated and looked at.
"""

import unittest

from engine import dials


class FunTest(unittest.TestCase):
    def test_the_boring_end_lands_on_his_painting(self) -> None:
        # Shown five results he called the untouched painting the boring one.
        # So the bottom of the dial has to be near enough to no edit at all.
        far, _ = dials.fun(dials.FUN_LEAST)

        self.assertLessEqual(far, 0.3)

    def test_the_fun_end_takes_all_of_the_model(self) -> None:
        far, _ = dials.fun(dials.FUN_MOST)

        self.assertEqual(far, 1.0)

    def test_going_up_never_goes_back(self) -> None:
        # Both numbers move one way only. A dial that doubled back would be
        # untellable from a broken one.
        befores = [dials.fun(at) for at in range(0, 11)]
        for (far, push), (next_far, next_push) in zip(befores, befores[1:]):
            self.assertGreaterEqual(next_far, far)
            self.assertGreaterEqual(next_push, push)

    def test_forced_is_the_fun_end_and_not_the_boring_one(self) -> None:
        # The direction that was got backwards. High guidance is not obedient
        # and dull, it is burnt: hard edges, flat colour, speckle. That is the
        # lossy look he asked for.
        _, gentle = dials.fun(dials.FUN_LEAST)
        _, forced = dials.fun(dials.FUN_MOST)

        self.assertLess(gentle, forced)

    def test_it_stops_where_the_looking_stopped(self) -> None:
        # Seven is the highest that has been generated and looked at. The model
        # takes ten.
        _, forced = dials.fun(dials.FUN_MOST)

        self.assertLessEqual(forced, 7.0)

    def test_where_it_opens_is_where_he_said_he_likes_it(self) -> None:
        far, push = dials.fun(dials.FUN_USUALLY)

        self.assertEqual(far, 1.0)
        self.assertGreaterEqual(push, 4.0)
        self.assertGreater(dials.FUN_USUALLY, (dials.FUN_LEAST + dials.FUN_MOST) / 2)

    def test_past_either_end_is_the_end(self) -> None:
        self.assertEqual(dials.fun(-5), dials.fun(dials.FUN_LEAST))
        self.assertEqual(dials.fun(99), dials.fun(dials.FUN_MOST))

    def test_the_numbers_stay_inside_what_the_boxes_accept(self) -> None:
        # far is 0.1 to 1 and guidance 1 to 10 on the model itself.
        for at in range(0, 11):
            far, push = dials.fun(at)
            with self.subTest(at=at):
                self.assertTrue(0.1 <= far <= 1.0)
                self.assertTrue(1.0 <= push <= 10.0)


if __name__ == "__main__":
    unittest.main()
